# ShopKart
Nginx (static frontend) -> Express API -> MongoDB Atlas. No CloudFront, no build step.

## Run
1. Atlas: create a free cluster and a DB user, and allow your server's IP under Network Access.
2. `cp .env.example .env` and fill it in.
3. `docker compose up -d --build`
4. `docker compose exec backend node seed.js`
5. Open http://<EC2 public DNS>

## Test
`cd backend && npm ci && npm test`

## AWS with only the ALB DNS name
- ALB listener :80, default rule to the frontend target group (port 80, health path `/`).
- Rule `/api/*` to the backend target group (port 5000, health path `/api/health`).
- The browser calls `/api` on the same host, so no CORS or hardcoded URL.
- On ECS behind that rule, nginx still needs an API_URL that resolves at startup: set it to `http://<ALB DNS name>`.
- ECS task secrets: keep MONGO_URI and JWT_SECRET in SSM Parameter Store or Secrets Manager.
- Atlas needs a fixed source IP to allow: use a NAT gateway Elastic IP (costs money) or, for short practice only, 0.0.0.0/0 with a strong password.
# Shopkart
