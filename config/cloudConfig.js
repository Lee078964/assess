// config/cloudConfig.js
import { SSMClient, GetParameterCommand } from "@aws-sdk/client-ssm";
import { SecretsManagerClient, GetSecretValueCommand } from "@aws-sdk/client-secrets-manager";

const myRegion = process.env.AWS_REGION || "ap-southeast-2";
const ssm = new SSMClient({ region: myRegion });
const secrets = new SecretsManagerClient({ region: myRegion });

// get one plain parameter (String)
async function getOne(name) {
  if (!name) return undefined;
  try {
    const out = await ssm.send(new GetParameterCommand({ Name: name, WithDecryption: false }));
    return out?.Parameter?.Value;
  } catch (e) {
    console.warn(`[warning] cannot read SSM param ${name}: ${e.name || e.message}`);
    return undefined;
  }
}

// get a secret JSON
async function getSecret(secretId) {
  if (!secretId) return undefined;
  try {
    const out = await secrets.send(new GetSecretValueCommand({ SecretId: secretId }));
    return out?.SecretString ? JSON.parse(out.SecretString) : undefined;
  } catch (e) {
    console.warn(`[warning] cannot read secret ${secretId}: ${e.name || e.message}`);
    return undefined;
  }
}

async function allAtOnce(tasks) {
  return Promise.all(tasks);
}

// load everything we need
export async function loadMyConfig() {
  // names (pointers) in SSM / Secrets
  const P_APP_BASE_URL     = process.env.P_APP_BASE_URL      || "/elie/appBaseUrl";
  const P_S3_BUCKET_VIDEOS = process.env.P_S3_BUCKET_VIDEOS  || "/elie/s3BucketVideos";
  const P_DDB_TABLE_VIDEOS = process.env.P_DDB_TABLE_VIDEOS  || "/elie/ddbTableVideos";
  const P_COG_USER_POOL    = process.env.P_COGNITO_USER_POOL || "/elie/cognito/userPoolId";
  const P_COG_CLIENT_ID    = process.env.P_COGNITO_CLIENT_ID || "/elie/cognito/clientId";
  const SECRET_COGNITO     = process.env.SECRET_COGNITO      || "n12077623-demosecret";

  // fetch values from SSM
  const [
    ssmAppBaseUrl,
    ssmBucket,
    ssmTable,
    ssmUserPoolId,
    ssmClientId
  ] = await allAtOnce([
    getOne(P_APP_BASE_URL),
    getOne(P_S3_BUCKET_VIDEOS),
    getOne(P_DDB_TABLE_VIDEOS),
    getOne(P_COG_USER_POOL),
    getOne(P_COG_CLIENT_ID),
  ]);

  // fetch secret
  const secretData = await getSecret(SECRET_COGNITO);
  const ssmClientSecret = secretData?.clientSecret;

  const cfg = {
    region: myRegion,
    appBaseUrl: ssmAppBaseUrl || process.env.APP_BASE_URL,
    s3Bucket:   ssmBucket     || process.env.S3_BUCKET_VIDEOS,
    ddbTable:   ssmTable      || process.env.DDB_TABLE_VIDEOS,
    userPoolId: ssmUserPoolId || process.env.COGNITO_USER_POOL_ID,
    clientId:   ssmClientId   || process.env.COGNITO_CLIENT_ID,
    clientSecret: ssmClientSecret || process.env.COGNITO_CLIENT_SECRET,
  };

  for (const [k, v] of Object.entries(cfg)) {
    if (!v) console.warn(`[warning] missing config value for: ${k}`);
  }
  return cfg;
}
