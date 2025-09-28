// config/cloudConfig.js
const { SSMClient, GetParameterCommand } = require("@aws-sdk/client-ssm");
const { SecretsManagerClient, GetSecretValueCommand } = require("@aws-sdk/client-secrets-manager");

const theRegion = process.env.AWS_REGION || "ap-southeast-2";
const ssmClient = new SSMClient({ region: theRegion });
const secretsClient = new SecretsManagerClient({ region: theRegion });

// Helper to fetch one plain parameter
async function getParameterValue(name) {
  const { Parameter } = await ssmClient.send(new GetParameterCommand({ Name: name, WithDecryption: false }));
  return Parameter.Value;
}

// Helper to fetch secret JSON
async function getSecretData(name) {
  const { SecretString } = await secretsClient.send(new GetSecretValueCommand({ SecretId: name }));
  return JSON.parse(SecretString);
}

async function loadMyConfig() {
  const APP_BASE_URL = await getParameterValue(process.env.P_APP_BASE_URL);
  const S3_BUCKET_VIDEOS = await getParameterValue(process.env.P_S3_BUCKET_VIDEOS);
  const DDB_TABLE_VIDEOS = await getParameterValue(process.env.P_DDB_TABLE_VIDEOS);

  let COGNITO_CLIENT_SECRET = null;
  if (process.env.SECRET_COGNITO) {
    const secretData = await getSecretData(process.env.SECRET_COGNITO);
    COGNITO_CLIENT_SECRET = secretData.clientSecret;
  }

  return { APP_BASE_URL, S3_BUCKET_VIDEOS, DDB_TABLE_VIDEOS, COGNITO_CLIENT_SECRET };
}

module.exports = { loadMyConfig };