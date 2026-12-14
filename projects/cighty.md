---
title: Cighty
description: A sightseeing app that shows you the places of interest around you.
links:
  - label: Website
    url: https://cighty.com
---

# Cighty

If you're looking for a marketing explanation of what Cighty is, click on the "Website" link above. This is the short technical explanation.

Cighty was created at the time I was working on customer data pipelines at Mercedes-Benz Tech Innovation. I wanted to experiment big data pipelines locally and we had this idea of the tourism app that fit perfectly.

I'm going to be focusing on the interesting stuff (not the frontend). The app is split into two parts: the data pipeline and the REST-backend.
The data pipeline takes in multiple data sources like Wikidata dumps, Wikipedia articles, QRank (ranking the wikidata objects), sitemaps and other smaller sources. This data is processed to retain only deduplicated, relevant and usable data, ranked by how interesting it would be for an end-user.
Additionally the pipeline does some precomputation for what the best combination of sights in a certain area to serve quickly.

This data is then fed into the backend system, which mostly handles the serving of this data. Maybe it's overly complex for an app that currently has like two users, but I was trying to make the design scalable. There are many cool architectures in this backend system as well (especially the image-cache system), which I'll almost certainly write a blog post about when I have time.

The app is free, privacy first and pretty cool (if you ask me). Give it a try, and be sure to give me suggestions on how to improve the app. You can message me about it via the in-app buttons, e-mail or on my socials listed on the website.
