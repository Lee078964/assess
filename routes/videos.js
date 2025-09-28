import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { checkAuth } from '../middleware/auth.js';
import { myConfig } from '../config.js';

import { S3Client, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, QueryCommand, GetCommand, DeleteCommand } from '@aws-sdk/lib-dynamodb';

const videoRouter = express.Router();

const onHillS3 = new S3Client({ region: myConfig.region });
const onHillDdb = DynamoDBDocumentClient.from(new DynamoDBClient({ region: myConfig.region }));

// consistent key helpers
const myPk = (email) => email;
const mySk = (id) => `video#${id}`;

// POST /videos  { filename, contentType } - { videoId, putUrl, getUrl }
videoRouter.post('/', checkAuth, async (req, res, next) => {
  try {
    const { filename, contentType } = req.body || {};
    if (!filename || !contentType) {
      return res.status(400).json({ error: 'filename and contentType required' });
    }

    const myVideoId = uuidv4();
    const s3Key = `${req.userData.myName}/${myVideoId}/${filename}`;

    // write metadata first (DDB)
    await onHillDdb.send(new PutCommand({
      TableName: myConfig.ddbTable,
      Item: {
        'qut-username': myPk(req.userData.email),
        sortKey: mySk(myVideoId),
        videoId: myVideoId,
        key: s3Key,
        filename,
        contentType,
        createdAt: new Date().toISOString()
      }
    }));

    // presign PUT
    const toPut = new PutObjectCommand({
      Bucket: myConfig.s3Bucket,
      Key: s3Key,
      ContentType: contentType
    });
    const putUrl = await getSignedUrl(onHillS3, toPut, { expiresIn: 3600 });

    // presign GET
    const toGet = new GetObjectCommand({
      Bucket: myConfig.s3Bucket,
      Key: s3Key
    });
    const getUrl = await getSignedUrl(onHillS3, toGet, { expiresIn: 3600 });

    res.json({ videoId: myVideoId, putUrl, getUrl });
  } catch (err) {
    next(err);
  }
});

// GET /videos  - list my videos
videoRouter.get('/', checkAuth, async (req, res, next) => {
  try {
    const out = await onHillDdb.send(new QueryCommand({
      TableName: myConfig.ddbTable,
      KeyConditionExpression: '#pk = :val',
      ExpressionAttributeNames: { '#pk': 'qut-username' },
      ExpressionAttributeValues: { ':val': myPk(req.userData.email) }
    }));
    res.json({ items: out.Items ?? [] });
  } catch (err) {
    next(err);
  }
});

// GET /videos/:id/url  - presigned GET
videoRouter.get('/:id/url', checkAuth, async (req, res, next) => {
  try {
    const myId = req.params.id;
    const itemOut = await onHillDdb.send(new GetCommand({
      TableName: myConfig.ddbTable,
      Key: { 'qut-username': myPk(req.userData.email), sortKey: mySk(myId) }
    }));
    const theItem = itemOut.Item;
    if (!theItem) return res.status(404).json({ error: 'Video not found' });

    const theGet = new GetObjectCommand({ Bucket: myConfig.s3Bucket, Key: theItem.key });
    const signedUrl = await getSignedUrl(onHillS3, theGet, { expiresIn: 3600 });
    res.json({ url: signedUrl });
  } catch (err) {
    next(err);
  }
});

// DELETE /videos/:id - delete DDB + S3
videoRouter.delete('/:id', checkAuth, async (req, res, next) => {
  try {
    const myId = req.params.id;

    const itemOut = await onHillDdb.send(new GetCommand({
      TableName: myConfig.ddbTable,
      Key: { 'qut-username': myPk(req.userData.email), sortKey: mySk(myId) }
    }));
    const theItem = itemOut.Item;
    if (!theItem) return res.status(404).json({ error: 'Video not found' });

    await onHillDdb.send(new DeleteCommand({
      TableName: myConfig.ddbTable,
      Key: { 'qut-username': myPk(req.userData.email), sortKey: mySk(myId) }
    }));

    await onHillS3.send(new DeleteObjectCommand({ Bucket: myConfig.s3Bucket, Key: theItem.key }));
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

export default videoRouter;
