---
title: Different approaches to Post-Quantum Cryptography: Signal and WireGuard
date: 2026-11-10
draft: true
---

# Different approaches to Post-Quantum Cryptography: Signal and WireGuard

A couple of weeks ago, I had to give a presentation at college on anything related to network technologies.
I'd already spent time with post-quantum (PQ) cryptography building the [D5 Messaging App](https://ewanfabiani.com/projects/d5-crypto/), which is based on the Signal protocol.
But I wanted to learn something new, so I looked at how the same quantum threat is being tackled in a different world: VPNs, and WireGuard in particular.  
I'll compare Signal (the secure messaging app) to proposals to make WireGuard (the blazingly fast VPN protocol baked into the Linux kernel) PQ-safe.

Both protocols work in a similar way: first, an asymmetric key exchange; then symmetric encryption for data transfer.
I’ll only look at the initial key exchange: PQXDH on Signal’s side and the handshake on PQ-WireGuard proposals. (Signal has also added post-quantum protection to its ongoing ratchet, but that’s too much to cover here.)

I'm also skipping the deep dive into why each part of the key exchange changed and what security guarantees it protects. That's a whole book, this is just a short blog post.

## The Quantum Threat

Both key exchanges are based on elliptic-curve Diffie-Hellman (DH) operations.
Those DH operations rely on the hardness of the discrete logarithm problem to provide security.

The [algorithms proposed by Shor](https://arxiv.org/abs/quant-ph/9508027) (in 1994) running on a large quantum computer would break most asymmetric cryptography in use today.
Using these algorithms, discrete logarithms and integer factorization can be solved in polynomial time.
This means that those DH operations in the key exchanges can't uphold security against future quantum computers, so they have to be reconsidered.

In contrast, symmetric encryption "only" gets a quadratic speedup on quantum computers with [Grover's Algorithm](https://arxiv.org/abs/quant-ph/9605043) (i.e. solving unstructured search in $\sqrt{n}$ time, crazy stuff). While it effectively halves security level, it doesn't break symmetric algorithms considered secure today.

This already matters today: if an attacker manages to get a recording of a key exchange that's vulnerable to quantum computer algorithms, they could store that recording and decrypt it in years, when the hardware exists.
Even if the exchanged data is encrypted symmetrically, that symmetric key could then be calculated from the decrypted key exchange.
That type of attack is called a "Harvest Now, Decrypt Later" (HNDL).

## WireGuard's solution

Before looking at WireGuard's Post-Quantum solutions, we first need to understand how the key exchange works, so let me present to you a super simplified version of how it works:

1. Alice is trying to create a secure tunnel to Bob, both have identity keypairs and they know each other's identity public key.

2. Alice generates a new one-time pair and sends the public key to Bob.

3. Upon receiving the message, Bob creates his own one-time keypair and sends the public key to Alice.

Now they can both derive a shared key using the _magic_ of DH!
A DH operation lets them compute the same number only by knowing their peer's public key.
The important thing you need to know is this:
$DH(A_{priv}, B_{pub}) = DH(B_{priv}, A_{pub})$.
So Alice and Bob can know the same shared secret!

They both already know each other's identity key, and now they even have each other's one-time public key.
They then compute 4 DH operations each: 2 of their own private keys with 2 of their peer's public key. Then they derive a symmetric key from those shared outputs.
After the symmetric key is established, the one-time keys, also called ephemeral keys, are destroyed.  
The ephemeral keys add protection against a leak of the identity private key: attackers can't derive the symmetric key, because the ephemeral keys don't exist anymore!
If we used 1 DH operation between only the identity keys and one of the two keys leaks, the attacker would be able to calculate the DH operation, and subsequently the symmetric key.

Now that we know roughly how WireGuard works, let's look at the options we have for PQ-cryptography.  
It has been pretty clear for many years that the standards for PQ-encryption will be moving towards Key Encapsulation Mechanisms (KEMs).
These algorithms lets a sender create a shared key and a ciphertext for a receiver using their public key, with the receiver being able to decrypt the same shared key from the ciphertext using their own private key.

One of the most popular proposed solutions to make WireGuard PQ-safe comes from a paper called [Post-quantum WireGuard](https://eprint.iacr.org/2020/379). In the proposed PQ-Wireguard, DH keys are replaced with PQ-KEMs: the initiator has a static and ephemeral key, the recipient has only a static key. The key exchange works like this:

1. Alice encapsulates a secret key to Bob's identity key.
2. She sends the encapsulated ciphertext with a new one-time PQ-KEM key to Bob.
3. Bob decapsulates the secret key and encapsulates two keys for alice: one to her static and one to Alice's ephemeral key and one to her identity key.
4. Alice decapsulates both keys and the two peers now have shared secrets to derive a symmetric key.

### A small note on replay attacks.

You may have noticed two big issues with my overly simplified explanation of these algorithms.

- How can Bob be sure that the sent ephemeral keys belong to Alice's identity key?
- How do we protect Bob from replay attacks in the PQ algorithm?

The first issue is due to my explanation:

- Pre-Quantum: Alice actually sends the equivalent of a hash of the DH outputs between her both keys and Bob's static key. This proves that the person holding both the ephemeral and static private key wants to initiate a communication to Bob's public key.
- PQ: Alice sends the equivalent of a hash of the secret she sent

There are many tools that do that, but I'll talk about [Rosenpass](https://rosenpass.eu/), and more specifically, the paper behind the idea: [Post-quantum WireGuard](https://eprint.iacr.org/2020/379).
It's a pretty interesting paper, it's relatively short and explains WireGuard and what needed to change to make it pq-safe.

WireGuard is officially still insecure against quantum attacks, but supports "pre-shared key" (PSK) as an add-on to harden encryption.
This PSK is then added to the key derivation function (a function that takes input and creates a fixed-length key) of the final symmetric key.
People then install a software that has its own post-quantum secure handshake, which then adds the quantum-secure PSK.
In practice, you run a separate tool that performs its own PQ-handshake and hands the results to WireGuard as the PSK.

## Signal's proven, but incomplete solution

Signal has hundreds of millions of users relying on it for privacy, so they've been one of the first messaging apps to implement post-quantum security.
Their solution has been running since 2023.

They have an unusual problem to solve: users can be offline while receiving their initial message from someone.

## Test

![alt text](/static/1774425125834.jpg)

| Test | Test1 |
| ---- | ----- |
| hi   | hi1   |
