pipeline {
  agent any // your agent label

  options { disableConcurrentBuilds(); timeout(time: 45, unit: 'MINUTES') }
  environment {
    AWS_REGION = 'us-east-1'
    CLUSTER_STAGING = 'shopkart-staging'
    CLUSTER_PROD = 'shopkart-prod'
    SERVICE = 'shopkart'
  }
  stages {
    stage('Test') {
      steps { dir('backend') { sh 'npm ci && npm test' } }
    }
    stage('SonarQube') {
      steps { withSonarQubeEnv('SonarQube') { sh 'sonar-scanner' } }   // your server name
    }
    stage('Quality gate') {
      steps { timeout(time: 5, unit: 'MINUTES') { waitForQualityGate abortPipeline: true } }
    }
    stage('Build images') {
      steps {
        script {
          env.TAG = env.GIT_COMMIT.take(7)
          env.REGISTRY = sh(returnStdout: true, script: 'aws sts get-caller-identity --query Account --output text').trim() + ".dkr.ecr.${env.AWS_REGION}.amazonaws.com"
        }
        sh 'docker build -t $REGISTRY/shopkart-backend:$TAG backend'
        sh 'docker build -t $REGISTRY/shopkart-frontend:$TAG frontend'
      }
    }
    stage('Trivy scan') {
      steps {
        sh '''
          for app in backend frontend; do
            trivy image --exit-code 1 --severity CRITICAL --ignore-unfixed $REGISTRY/shopkart-$app:$TAG
          done
        '''
      }
    }
    stage('Push to ECR') {
      when { anyOf { branch 'develop'; branch 'main' } }
      steps {
        sh '''
          aws ecr get-login-password --region $AWS_REGION | docker login -u AWS --password-stdin $REGISTRY
          docker push $REGISTRY/shopkart-backend:$TAG
          docker push $REGISTRY/shopkart-frontend:$TAG
        '''
      }
    }
    stage('Deploy staging') {
      when { branch 'develop' }
      steps { script { deploy(env.CLUSTER_STAGING, 'shopkart-staging') } }
    }
    stage('Approve') {
      when { branch 'main' }
      steps { input message: 'Deploy to production?' }
    }
    stage('Deploy production') {
      when { branch 'main' }
      steps { script { deploy(env.CLUSTER_PROD, 'shopkart-prod') } }
    }
  }
}

// Registers a new task definition revision with this build's images, then updates the service
def deploy(String cluster, String family) {
  withEnv(["CLUSTER=${cluster}", "FAMILY=${family}"]) {
    sh '''
      set -e
      aws ecs describe-task-definition --region $AWS_REGION --task-definition $FAMILY --query taskDefinition \
      | jq --arg b "$REGISTRY/shopkart-backend:$TAG" --arg f "$REGISTRY/shopkart-frontend:$TAG" \
        '(.containerDefinitions[] | select(.name=="backend").image) = $b
         | (.containerDefinitions[] | select(.name=="frontend").image) = $f
         | del(.taskDefinitionArn,.revision,.status,.requiresAttributes,.compatibilities,.registeredAt,.registeredBy)' > taskdef.json
      ARN=$(aws ecs register-task-definition --region $AWS_REGION --cli-input-json file://taskdef.json --query taskDefinition.taskDefinitionArn --output text)
      aws ecs update-service --region $AWS_REGION --cluster $CLUSTER --service $SERVICE --task-definition $ARN > /dev/null
      aws ecs wait services-stable --region $AWS_REGION --cluster $CLUSTER --services $SERVICE || aws ecs wait services-stable --region $AWS_REGION --cluster $CLUSTER --services $SERVICE
    '''
  }
}
