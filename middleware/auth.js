// middleware/auth.js
import { CognitoJwtVerifier } from 'aws-jwt-verify';
import { myConfig } from '../config/runtimeConfig.js';

let onHillJwtVerifier;

function getVerifier() {
  if (onHillJwtVerifier) return onHillJwtVerifier;
  if (!myConfig.userPoolId || !myConfig.clientId) {
    throw new Error('Cognito config missing (userPoolId/clientId). Check SSM/Secrets or env fallbacks.');
  }
  onHillJwtVerifier = CognitoJwtVerifier.create({
    userPoolId: myConfig.userPoolId,
    tokenUse: 'id',
    clientId: myConfig.clientId,
  });
  return onHillJwtVerifier;
}

export async function checkAuth(req, res, next) {
  try {
    const theHeader = req.headers.authorization || '';
    const theToken = theHeader.startsWith('Bearer ') ? theHeader.slice(7) : null;
    if (!theToken) return res.status(401).json({ error: 'Missing Bearer token' });

    const payload = await getVerifier().verify(theToken);

    req.userData = {
      myName: payload['cognito:username'] || payload.email,
      email: payload.email || payload['cognito:username'],
      sub: payload.sub,
      groups: payload['cognito:groups'] || [],
    };

    next();
  } catch (err) {
    console.error('JWT verification failed:', err);
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

// Protect admin (or any group) routes
export function requireGroup(groupName) {
  return (req, res, next) => {
    const groups = req.userData?.groups || [];
    if (!groups.includes(groupName)) {
      return res.status(403).json({ error: `${groupName}s only` });
    }
    next();
  };
}
