# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.


# Backend Deployment Flow: Local Docker → Amazon ECR → Amazon ECS

This document explains how the backend Docker image is built, stored in **Amazon ECR** (Elastic Container Registry), and deployed/run on **Amazon ECS** (Elastic Container Service).

## Architecture Overview

1. **Local Build & Tag:** Build the backend Docker image locally and tag it with your Amazon ECR repository URI.
2. **Push to ECR:** Authenticate Docker with AWS and push the image to **Amazon ECR**, which acts as private Docker image storage.
3. **Pull & Run on ECS:** An **Amazon ECS Task Definition** points to that ECR image URI, and an **ECS Service** (on Fargate or EC2) pulls the image from ECR and runs the container(s).

```text
[Developer / CI] ──(docker build & push)──▶ [Amazon ECR]
                                                │
                                          (image pull)
                                                ▼
                                     [Amazon ECS Task / Service]
                                                │
                                         (serves traffic)
                                                ▼
                                        [Clients / Frontend]



public DNS live website

docker-aws-yt-ALB-1580776323.ap-northeast-1.elb.amazonaws.com






