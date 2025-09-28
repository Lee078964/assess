import express from 'express';
import crypto from 'crypto';
import { myConfig } from '../config.js';
import {
  CognitoIdentityProviderClient,
  SignUpCommand,
  ConfirmSignUpCommand,
  InitiateAuthCommand
} from '@aws-sdk/client-cognito-identity-provider';

const authRouter = express.Router();

const onHillAuthClient = new CognitoIdentityProviderClient({ region: myConfig.region });

function forTheUpdateSecretHash(usernameOrEmail) {
  if (!myConfig.clientSecret) return undefined;
  const hmac = crypto.createHmac('sha256', myConfig.clientSecret);
  hmac.update(usernameOrEmail + myConfig.clientId);
  return hmac.digest('base64');
}

// POST /auth/signup  { username, password, email }
authRouter.post('/signup', async (req, res, next) => {
  try {
    const { username, password, email } = req.body || {};
    if (!username || !password || !email) {
      return res.status(400).json({ error: 'username, password, email required' });
    }

    const theUpdate = new SignUpCommand({
      ClientId: myConfig.clientId,
      SecretHash: forTheUpdateSecretHash(username),
      Username: username,
      Password: password,
      UserAttributes: [{ Name: 'email', Value: email }]
    });

    const out = await onHillAuthClient.send(theUpdate);
    res.json({
      userConfirmed: out.UserConfirmed ?? false,
      codeDelivery: out.CodeDeliveryDetails
    });
  } catch (err) {
    next(err);
  }
});

// POST /auth/confirm  { username, code }
authRouter.post('/confirm', async (req, res, next) => {
  try {
    const { username, code } = req.body || {};
    if (!username || !code) return res.status(400).json({ error: 'username and code required' });

    const onHill = new ConfirmSignUpCommand({
      ClientId: myConfig.clientId,
      SecretHash: forTheUpdateSecretHash(username),
      Username: username,
      ConfirmationCode: code
    });

    await onHillAuthClient.send(onHill);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

// POST /auth/login  { username, password }  - IdToken, AccessToken, RefreshToken
authRouter.post('/login', async (req, res, next) => {
  try {
    const { username, password } = req.body || {};
    if (!username || !password) return res.status(400).json({ error: 'username and password required' });

    const forTheUpdate = new InitiateAuthCommand({
      ClientId: myConfig.clientId,
      AuthFlow: 'USER_PASSWORD_AUTH',
      AuthParameters: {
        USERNAME: username,
        PASSWORD: password,
        ...(myConfig.clientSecret ? { SECRET_HASH: forTheUpdateSecretHash(username) } : {})
      }
    });

    const out = await onHillAuthClient.send(forTheUpdate);
    const theId = out.AuthenticationResult?.IdToken;
    if (!theId) return res.status(401).json({ error: 'Login failed' });

    res.json({
      idToken: theId,
      accessToken: out.AuthenticationResult?.AccessToken,
      refreshToken: out.AuthenticationResult?.RefreshToken
    });
  } catch (err) {
    next(err);
  }
});

export default authRouter;
