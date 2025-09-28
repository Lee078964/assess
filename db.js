// db.js
const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, PutCommand, QueryCommand, GetCommand, UpdateCommand } = require("@aws-sdk/lib-dynamodb");
const { loadMyConfig } = require("./config/cloudConfig");

const theRegion = process.env.AWS_REGION || "ap-southeast-2";
const ddbDocClient = DynamoDBDocumentClient.from(new DynamoDBClient({ region: theRegion }));

async function saveVideoRecord(videoData) {
  const { DDB_TABLE_VIDEOS } = await loadMyConfig();
  await ddbDocClient.send(new PutCommand({
    TableName: DDB_TABLE_VIDEOS,
    Item: {
      "qut-username": videoData.ownerUsername,
      videoId: videoData.id,
      ...videoData
    }
  }));
  return videoData;
}

async function getUserVideos(username) {
  const { DDB_TABLE_VIDEOS } = await loadMyConfig();
  const result = await ddbDocClient.send(new QueryCommand({
    TableName: DDB_TABLE_VIDEOS,
    KeyConditionExpression: "#u = :u",
    ExpressionAttributeNames: { "#u": "qut-username" },
    ExpressionAttributeValues: { ":u": username }
  }));
  return result.Items || [];
}

async function getVideoRecord(videoId, username) {
  const { DDB_TABLE_VIDEOS } = await loadMyConfig();
  const result = await ddbDocClient.send(new GetCommand({
    TableName: DDB_TABLE_VIDEOS,
    Key: { "qut-username": username, videoId }
  }));
  return result.Item || null;
}

async function updateTranscodeStatus(username, videoId, formatInfo) {
  const { DDB_TABLE_VIDEOS } = await loadMyConfig();
  await ddbDocClient.send(new UpdateCommand({
    TableName: DDB_TABLE_VIDEOS,
    Key: { "qut-username": username, videoId },
    UpdateExpression: "SET transcoded = :t, formats = list_append(if_not_exists(formats, :empty), :f)",
    ExpressionAttributeValues: {
      ":t": true,
      ":empty": [],
      ":f": [formatInfo]
    }
  }));
}

module.exports = { saveVideoRecord, getUserVideos, getVideoRecord, updateTranscodeStatus };