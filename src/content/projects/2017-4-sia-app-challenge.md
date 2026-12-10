---
layout: project
title: SIA App Challenge
image_path: 
orderid: 23
date: 2017-10-21
blurb: 'Track airline serviceware inventory to reduce waste'
---
::image-full{file="/2017/4/sia-1.jpg" alt="SIA AppChallenge Participants" height="450px" type="full"}
<p class='sublead'>The 3rd SIA App Challenge is a coding competition which required participants to build an application that would solve actual airline customer and operational business challenges. </p> 
<!--more-->

The challenges covered the following areas: 

1. Customer Challenges:
- Digital Singapore Stopover Holiday
- Cabin Seats Display
- Gamification of the KrisFlyer Programme
- Accurate Contact Information for Timely Flight Updates

2. Operations Challenges:
- Cargo Shipment Management
- Tracking Inventory to Reduce Wastage
- Cabin Defects Management

Based on theme “Be Part of SIA’s Digital Transformation”, over 80 teams took part in the Open and Student Category to create fresh solutions.

### Challenge Brief: Tracking Inventory to Reduce Wastage
Currently, there is no tracking of the actual usage or disposal of high value serviceware (crockery, cutlery, glassware) once they are issued out from airline caterers’ warehouses worldwide, and used on the flights. In ensuring a constant supply of these items, airlines need to reduce wastage and optimise utilisation through practical yet sustainable technology. _How can airline track such serviceware and optimise airline inventory to minimise wastage?_

### Learning points
The logistics complexity and wastage from inflight services is noteworthy:
- A single, long-haul Boeing 747 has over 40,000 items loaded onto it before it flies. 
- According to the IATA, airlines produced 5.2 million tonnes of product and food waste in a single year (more than the weight of 10,000 Boeing 747s) - and will produce over 10 million tonnes annually by 2030! 
- The total in-flight waste was estimated to be up to 500kg per flight, largely contributed by onboard catering.  

Unfortunately, limited inventory visibility and accounting has led to inefficient inventory levels and cost escalations. 
Better tracking of catering logistics could therefore cut cost and waste at scale. 

### Idea: Aircounter
::image-full{file="/2017/4/screenshots-app.png" alt="Aircounter screens: a web inventory list counting spoons and forks for a flight, an analytics page with charts of crockery, cutlery and glassware in and out, and a phone camera view drawing boxes around a fork, knife and spoon with running counts" height="350px" caption="Aircounter prototype: counting cutlery with the phone camera, with web screens for flight inventory and analytics"}
"Aircounter" is designed as a practical way to count many items at once for inventory tracking. 
Using Computer Vision (i.e. Tensorflow Object Detection API) technology, our solution identifies and counts items simply by pointing a mobile phone camera at it. 

::image-full{file="/2017/4/sia-2.jpg" alt="Three team members in blue AppChallenge T-shirts pose beside the Singapore Airlines AppChallenge backdrop reading Be Part of SIA's Digital Transformation" height="350px" caption="Our team at the SIA App Challenge"}

As compared to RFID, our solution will not incur additional cost and time for purchasing and applying electronic tags or sensors and avoids the electronic waste they create. This approach can be applied to a diverse range of objects, including assets that are too small for the use of barcodes. 

Aircounter also provides a web interface that lets users inspect and confirm the number of articles received based on pre-registered information. Images recorded can also be used for auditing shipments. Through this approach we aim to improve the logistics efficiency and accountability.

Reference: [SIA App Challenge 2017](https://nusenterprise.medium.com/flying-high-with-the-winners-of-the-sia-app-challenge-2017-c9333c5d3d1d)