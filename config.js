import 'dotenv/config';

export const myConfig = {
  region: process.env.AWS_REGION || 'ap-southeast-2',
  userPoolId: process.env.COGNITO_USER_POOL_ID,
  clientId: process.env.COGNITO_CLIENT_ID,
  clientSecret: process.env.COGNITO_CLIENT_SECRET,
  s3Bucket: process.env.S3_BUCKET_VIDEOS,
  ddbTable: process.env.DDB_TABLE_VIDEOS,
  appBaseUrl: process.env.APP_BASE_URL || 'http://localhost:3000'
};

for (const [k, v] of Object.entries(myConfig)) {
  if (!v) console.warn(`[warning] Missing config value for: ${k}`);
}
