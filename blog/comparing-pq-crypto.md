---
title: The Offline Problem: Post-Quantum Key Exchanges in Signal and WireGuard
date: 2026-12-14
---

# The Offline Problem: Post-Quantum Key Exchanges in Signal and WireGuard

A couple of weeks ago, I had to give a presentation at college on anything related to network technologies.
I'd already spent time with post-quantum (PQ) cryptography building the [D5 Messaging App](https://ewanfabiani.com/projects/d5-crypto/), which is based on the Signal protocol.
But I wanted to learn something new, so I looked at how the same quantum threat is being tackled in a different world: VPNs, and [WireGuard](https://www.wireguard.com/papers/wireguard.pdf) in particular.  
I'll compare Signal (the secure messaging app) to proposals to make WireGuard (the blazingly fast VPN protocol baked into the Linux kernel) PQ-safe.

Both protocols work in a similar way: first, an asymmetric key exchange; then symmetric encryption for data transfer.
I'll only look at the initial key exchange: PQXDH on Signal's side and the handshake on PQ-WireGuard proposals.
Spoiler: the biggest difference between them comes down to one simple question: is the other person online?

What I'm skipping in this post:

- Anything happening after the initial key exchange, including Signal's PQ ratchet.
- A deep dive into why each part of the key exchange changed and what security guarantees it protects.

I'm simplifying a lot here, so if you're a cryptographer, please be nice; the papers are linked.

## 1. The quantum threat

Both key exchanges are based on elliptic-curve Diffie-Hellman (DH) operations.
Those DH operations rely on the hardness of the discrete logarithm problem to provide security.

The [algorithms proposed by Shor](https://arxiv.org/abs/quant-ph/9508027) (in 1994) running on a large quantum computer would break most asymmetric cryptography in use today.
Using these algorithms, discrete logarithms and integer factorization can be solved in polynomial time.
This means that those DH operations in the key exchanges can't uphold security against future quantum computers, so they have to be reconsidered.

In contrast, symmetric encryption "only" gets a quadratic speedup on quantum computers with [Grover's Algorithm](https://arxiv.org/abs/quant-ph/9605043) (i.e. solving unstructured search in $\sqrt{n}$ time, crazy stuff). While it effectively halves the security level, it doesn't break symmetric cryptography considered secure today.

This already matters today: if an attacker manages to get a recording of a key exchange that's vulnerable to quantum computer algorithms, they could store that recording and decrypt it in years, when the hardware exists.
Even if the exchanged data is encrypted symmetrically, that symmetric key could then be calculated from the decrypted key exchange.
That type of attack is called "Harvest Now, Decrypt Later" (HNDL).

## 2. WireGuard's solution

Before looking at WireGuard's post-quantum solutions, we first need to understand how the key exchange works, so let me present to you a super simplified version of how it works:

1. Alice is trying to create a secure tunnel to Bob, both have identity keypairs and they know each other's identity public key.

2. Alice generates a new one-time keypair and sends the public key to Bob.

3. Upon receiving the message, Bob creates his own one-time keypair and sends the public key to Alice.

Now they can both derive a shared key using the _magic_ of DH!
A DH operation lets them compute the same number only by knowing their peer's public key and their own private key.
The important thing you need to know is this:
$DH(A_{priv}, B_{pub}) = DH(B_{priv}, A_{pub})$.
So Alice and Bob can know the same shared secret!

They both already know each other's identity key, and now they even have each other's one-time public key.
They then compute 4 DH operations each: 2 of their own private keys with 2 of their peer's public key. Then they derive a symmetric key from those shared outputs.
After the symmetric key is established, the one-time keys, also called ephemeral keys, are destroyed.  
The ephemeral keys add protection against a leak of the identity private key: attackers can't derive the symmetric key, because the ephemeral keys don't exist anymore!
If we used 1 DH operation between only the identity keys and one of the two keys leaks, the attacker would be able to calculate the DH operation, and subsequently the symmetric key.

Now that we roughly know how WireGuard works, let's look at the options we have for post-quantum cryptography.  
It has been pretty clear for many years that the standards for PQ encryption will be moving towards Key Encapsulation Mechanisms (KEMs). In fact: as of the writing of this post, NIST has standardized post-quantum cryptographic algorithms only for [KEMs](https://csrc.nist.gov/pubs/fips/203/final) and [digital signatures](https://csrc.nist.gov/pubs/fips/204/final), but not for other cryptographic functionalities yet.
KEMs are a form of asymmetric encryption that lets a sender create a shared key and a ciphertext for a receiver using their public key, with the receiver being able to decrypt the same shared key from the ciphertext using their private key.
These algorithms are the simplest family of asymmetric encryption: you can't pick what to encrypt, the key size you share is set. This avoids a whole set of potential weaknesses that a cipher can have.

One of the most popular proposed solutions to make WireGuard PQ-safe comes from a paper called [Post-quantum WireGuard](/papers/post-quantum-wireguard/).
It's a pretty interesting paper. It's relatively short and explains WireGuard and what needed to change to make it PQ-safe (I recommend taking a look at it, really cool).
In the proposed PQ-WireGuard, DH keys are replaced with PQ-KEMs: the initiator has an identity and ephemeral key, the recipient has only an identity key. The key exchange works like this:

1. Alice encapsulates a secret key to Bob's identity key.
2. She sends the encapsulated ciphertext with a new one-time PQ-KEM key to Bob.
3. Bob decapsulates the secret key and encapsulates two keys for Alice: one to her identity and one to Alice's ephemeral key.
4. Alice decapsulates both keys and the two peers now have shared secrets to derive a symmetric key.

After all this talking, as I said: WireGuard is part of the Linux kernel, and that version is still not PQ-safe. So how do people use this new "PQ-WireGuard"?
WireGuard lets you customize one thing about its key exchange: a Pre-Shared Key (PSK), which is added on top of the regular handshake.
This forces hackers to not only crack the regular handshake, but also figure out the PSK. So to make the entire handshake PQ-safe you'd only need to make the PSK uncrackable via quantum computers.

So you have to somehow exchange a PQ-secure key before performing the regular WireGuard key exchange.
And of course, there are many tools for that. I'll talk about the most popular and also the one (conveniently) based on the paper I just explained: [Rosenpass](https://rosenpass.eu/), which publishes a [technical whitepaper](https://rosenpass.eu/whitepaper.pdf).
Rosenpass, simply explained, just does the PQ-WireGuard handshake and passes the shared key from that to the PSK of the regular WireGuard handshake. It's a simple add-on that makes your VPNs just a little safer.
Big commercial VPNs may use their own protocols like [Mullvad VPN](https://mullvad.net/en/blog/quantum-resistant-tunnels-are-now-the-default-on-desktop) does.

## 3. Why (first-message) authentication is hard

You may have noticed two big issues with my overly simplified explanation of these protocols.

- How can Bob be sure that the sent ephemeral keys belong to Alice's identity key?
- How do we protect Bob from replay attacks in general?

Pre-quantum, both questions can be answered pretty easily:

1.  Alice actually sends the equivalent of a hash of the 2 DH outputs between her ephemeral and identity key, and Bob's identity key. This proves that the person holding both the ephemeral and identity private key wants to initiate a communication to Bob's public key. Only Bob or Alice could have created that hash of the 2 DH outputs, because it either requires Bob's private key OR Alice's ephemeral and identity private keys.
2.  Simple replay attacks are circumvented by cryptographically binding a timestamp (or any integer) to the request, having the recipient keep track of the highest number received and only accept strictly increasing timestamp requests. Since the first message proves that the sender has her identity and ephemeral private key AND that both keys belong to the same request, the recipient can directly notice that someone is trying a replay attack and skip calculating a response.

For post-quantum, the situation gets a little more complicated.

In the PQ handshake, Bob can't verify the first message at all. Why? Because there's no practical, widely trusted PQ-equivalent for those DH calculations used.
Alice sends an encrypted ciphertext to Bob's identity public key, an ephemeral public key and a hash of her identity public key in her PQ-first-message.
Anyone can create the encrypted ciphertext to Bob's public key, generate a random ephemeral key and find Alice's public key to hash. Bob has no way to prove Alice sent the first message.
Alice still gets authenticated, just one step later: Bob's reply encapsulates a key to her identity key, so only the real Alice can finish the handshake. But until then, Bob has to do the work for anyone who sends him a first message. This can be abused as a denial-of-service attack. (WireGuard has a cookie mechanism to soften this, but it doesn't fix the root problem)

The obvious solution to this problem is digital signatures: a signature proves that the person holding the private key is sending that message. But this approach has two issues:

1. Post-quantum secure digital signature algorithms have incredibly long signatures. The current NIST standardized algorithms need thousands of bytes per signature. For comparison: a classical Ed25519 signature is 64 bytes, while ML-DSA (standardized PQ algorithm) needs ~2,400 bytes. Since the WireGuard handshake is redone every 2 minutes, the handshake should also be kept as lean as possible.

2. You lose deniability. Deniability is a cryptographic guarantee that if you send a message to someone, they cannot prove that you sent that message. This is done by making sure the ciphertext you are sending could have been produced using the recipient's private keys, so that they could have also been faking the entire conversation. With DH operations, both Alice and Bob can create the same outputs using their private keys, which means both can fake the other person talking to them. With regular signatures, Bob cannot just "fake" a signature Alice would have created, and so it proves Alice must have initiated the conversation. Ring signatures exist where signatures can be created by Bob and Alice both, but the PQ versions of these are still in active research. And these PQ ring signatures will probably still be way bigger than regular ones.

## 4. Signal's proven but incomplete solution

Signal has hundreds of millions of users relying on it for privacy, so they've been one of the first messaging apps to implement post-quantum security.
Their solution, called [PQXDH (Post-Quantum eXtended Diffie-Hellman)](https://signal.org/docs/specifications/pqxdh/), has been running since 2023, and its implementation was even recently [formally proven to provide the claimed security specifications by Google DeepMind](https://deepmind.google/documents/36/Formal_Verification_of_Signal_4.pdf).

They have an unusual problem to solve: users can be offline while receiving their initial message from someone.
Why is this a problem? As you have seen in the handshake of PQ-WireGuard, to authenticate Alice to Bob, Bob needs to encapsulate a key to Alice during the key exchange. If Bob is offline, he is unable to create such a challenge, thus such a key exchange wouldn't work.

Classical WireGuard has the same problem, but it's much smaller: without Bob's ephemeral key, you'd only lose replay protection and forward secrecy, and Signal's ratchet mostly recovers the latter.

And just like that, we're pretty close to uncovering Signal's algorithm. Their handshake is similar to WireGuard's regular handshake without Bob's ephemeral key, but with some add-ons.

1. When Bob publishes his key to the central server, he also publishes a couple of extra ephemeral keys. Alice can then fetch one of Bob's ephemeral keys and assume he's going to use that one. This fully protects against the issues that I mentioned, but also has its limits. When Bob runs out of extra ephemeral keys, the handshake is vulnerable against the attacks mentioned above. Alongside them, Bob publishes a medium-term signed prekey, signed with his identity key, which every handshake uses. Bob must keep publishing new keys whenever they're about to run out to keep replay protection.

2. To make the algorithm post-quantum, Bob also publishes a PQ-KEM key for each regular ephemeral key. Additionally, he creates a single "last-resort" PQ-KEM key. Alice then encapsulates a key to this ephemeral PQ-KEM key or when there are none left, to the "last-resort" key. This makes the handshake secure against anyone trying to listen in passively with a quantum computer.

### 4.1 Why this algorithm isn't future-proof

PQXDH is secure against passive quantum attackers, which is what matters today, since quantum computers strong enough to break current encryption don't exist yet.
But the handshake's authentication is still entirely classical: Alice and Bob authenticate each other through DH operations on their identity keys, and Bob's signed prekey and PQ keys are signed with a classical signature. And since Bob is offline, Signal can't fall back on the PQ-WireGuard trick of encapsulating a key back to Alice.

An active attacker with a powerful quantum computer could impersonate either party when a new session is set up, and read everything in the sessions they intercept that way. Conversations recorded before that point stay safe, though, and that's what PQXDH was built for.

## 5. Conclusion

It's pretty interesting to see how these two very different protocols with very different goals are still pretty similar if you look at them from a little further away. Rosenpass+WireGuard and PQXDH are both hybrid protocols that work with the defence-in-depth principle by requiring an attacker to break both classical and the new post-quantum cryptography. This makes them a sensible choice in an era where both classical encryption and the new and untested post-quantum encryption look a little shaky.

The real difference comes down to one question: is the other side online? WireGuard peers always are, so PQ-WireGuard can authenticate Alice by encapsulating a key back to her. Signal can't assume that, because Bob might be asleep with his phone off. PQXDH protects what's under attack today: someone listening to the conversation and waiting for a quantum computer, and leaves authentication classical until there's a good way to do it asynchronously.

That's the open problem: post-quantum authentication that works when the other person is offline, is small enough to send constantly, and ideally keeps deniability too. PQ ring signatures and KEM-based approaches are the main directions this research could go towards, but neither is practical yet. Signal has already made its [ratchet post-quantum](https://signal.org/blog/spqr/), so I'd bet the handshake's authentication is next. When that happens, I'll write the follow-up.
