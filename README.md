# ShopKart: CI/CD pipeline to AWS ECS

A small e-commerce app (products, cart, orders, admin) with a Jenkins multibranch pipeline that tests, scans, builds and deploys it to staging and production on AWS ECS Fargate.

![Pipeline stages](docs/images/pipeline.png)

## Architecture

```mermaid
flowchart LR
  Dev[Developer] --> GH[GitHub]
  J[Jenkins on EC2] -->|polls| GH
  J <--> S[SonarQube on EC2]
  J -->|push images| ECR[Amazon ECR]
  J -->|deploy| ECS
  ECR --> ECS
  User --> ALB
  ALB -->|:80 production, :8080 staging| ECS[ECS Fargate]
  ECS --> DB[(MongoDB Atlas)]
  SSM[Parameter Store] -->|secrets| ECS
```

Each ECS task runs two containers: **Nginx** (static frontend, proxies `/api` to localhost) and the **Express API**.

## Tech stack

| Area | Tools |
|---|---|
| App | HTML, CSS, JavaScript, Node.js 22, Express, Mongoose |
| Database | MongoDB Atlas |
| CI/CD | Jenkins (multibranch), Docker |
| Quality and security | SonarQube, Trivy |
| AWS | ECR, ECS Fargate, ALB, IAM, SSM Parameter Store, CloudWatch Logs |

## Pipeline

| Stage | What it does | Runs on |
|---|---|---|
| Test | `npm ci` and unit tests | all branches |
| SonarQube and quality gate | static analysis, stops on a failed gate | all branches |
| Build images | backend and frontend, tagged with the commit SHA | all branches |
| Trivy scan | fails on fixable critical vulnerabilities | all branches |
| Push to ECR | publishes both images | `develop`, `main` |
| Deploy staging | new task definition revision, waits until stable | `develop` |
| Approve and deploy production | manual approval, then deploy | `main` |

Changes reach production through a pull request from `develop` to `main`.

![Manual approval](docs/images/approval.png)
![SonarQube result](docs/images/sonarqube.png)

## Run locally

You need Docker Compose and a MongoDB Atlas cluster that allows your IP.

```bash
cp .env.example .env      # fill in the values
docker compose up -d --build
docker compose exec backend node seed.js
```

Open `http://localhost`. To run the tests: `cd backend && npm ci && npm test`.

![ShopKart](docs/images/app.png)

## Deploy on AWS

1. Create ECR repositories `shopkart-backend` and `shopkart-frontend`.
2. Store `/shopkart/MONGO_URI` and `/shopkart/JWT_SECRET` in Parameter Store, and let `ecsTaskExecutionRole` read them.
3. Create clusters `shopkart-staging` and `shopkart-prod`, each with a task definition family of the same name and a service named `shopkart`. Set `API_URL=http://127.0.0.1:5000` on the frontend container.
4. Create one ALB with two IP target groups (health path `/api/health`): port 80 for production, 8080 for staging.
5. Give the Jenkins instance an IAM role for ECR push, ECS deploy and `iam:PassRole`. It needs Node 22, Docker, AWS CLI, jq, Trivy and SonarScanner.
6. Add a SonarQube server named `SonarQube` in Jenkins, a SonarQube webhook to `/sonarqube-webhook/`, and a multibranch pipeline for this repository.

## Problems solved along the way

- **503 from the ALB:** targets were `unused` because of an Availability Zone mismatch.
- **Critical CVE in the MongoDB driver:** upgraded Mongoose to 9.x.
- **Critical CVE in the base image's npm:** removed npm from the runtime image.
- **Deployment waiter timeouts:** shortened target group health checks and deregistration delay.

## Limitations and next steps

- HTTP only; HTTPS needs a domain and certificate.
- Staging and production share one database.
- Few unit tests and no coverage report. SonarQube still lists open security and reliability issues, although the quality gate passes.
- Infrastructure is created manually; Terraform is a next step, along with a Jenkins shared library and notifications.
