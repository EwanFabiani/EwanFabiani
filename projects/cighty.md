---
title: Cighty
description: A sightseeing app that shows you the places of interest around you.
links:
  - label: Website
    url: https://cighty.com
---

# Cighty

If you're looking for a marketing explanation of what Cighty is, click on the "Website" link above. This is the short technical explanation.

Cighty was created while I was working on customer data pipelines at Mercedes-Benz Tech Innovation. I wanted to experiment with big data pipelines locally and we had this idea of the tourism app that fit perfectly.

I'm going to be focusing on the interesting stuff (not the frontend). The app is split into two parts: the data pipeline and the REST backend.
The data pipeline takes in multiple data sources like Wikidata dumps, Wikipedia articles, QRank (ranking the Wikidata objects), sitelinks and other smaller sources. This data is processed to retain only deduplicated, relevant and usable data, ranked by how interesting it would be for an end-user.
Scores are also compared to nearby objects so that a church in a small town doesn't have a small score because it's compared to the Eiffel Tower.
It also precomputes which sights to show at each zoom level and ready-made day plans for cities, so the backend can answer quickly.

The data pipeline ingests 100+ million Wikidata entities, after processing only ~5 million are left. Each ranked from 0-100 on how much it matters to a user. The rank takes many things into account like: what it is (museum, monument, church... 50+ types of places sorted into 17 categories), how popular it is with QRank, if it has articles (and how many), and many more things.

This data is then fed into the backend system, which mostly handles the serving of this data. Maybe it's overly complex for an app that currently has like two users, but I was trying to make the design scalable. There are many cool architectures in this backend system as well (especially the image-cache system), which I'll almost certainly write a blog post about when I have time.

Technologies used:

- Kotlin/Spring Boot for the backend server
- Postgres + PostGIS for storing sights
- Cloudflare workers + R2 object storage for image serving
- Python scripts, duckdb, parquet for the pipeline
- Docker Compose, Nginx to host the backend
- Grafana, Prometheus for monitoring, with Telegram alerts
- Claude API to generate short hooks for places
- React native, TypeScript, Mapbox for the frontend

The app is free, privacy first and pretty cool (if you ask me). Give it a try, and be sure to give me suggestions on how to improve the app. You can message me about it via the in-app buttons, email or on my socials listed on the website.
