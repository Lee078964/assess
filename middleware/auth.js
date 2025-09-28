import { CognitoJwtVerifier } from 'aws-jwt-verify';
import { myConfig } from '../config.js';

const onHillJwtVerifier = CognitoJwtVerifier.create({
  userPoolId: myConfig.userPoolId,
  tokenUse: 'id',
  clientId: myConfig.clientId
});

export async function checkAuth(req, res, next) {
  try {
    const theHeader = req.headers.authorization || '';
    const theToken = theHeader.startsWith('Bearer ') ? theHeader.slice(7) : null;
    if (!theToken) return res.status(401).json({ error: 'Missing Bearer token' });

    const payload = await onHillJwtVerifier.verify(theToken);

    req.userData = {
      myName: payload['cognito:username'] || payload.email,
      email: payload.email || payload['cognito:username'],
      sub: payload.sub
    };
    next();
  } catch (err) {
    console.error('JWT verification failed:', err);
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}
