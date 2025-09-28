// load-test.js (snippets)
const axios = require("axios");
const fs = require("fs");
const FormData = require("form-data");
const API_BASE_URL = "http://<subdomain>.cab432.com:3000";
const TEST_VIDEO_FILE_PATH = "./test-video.mp4";

let authToken = "";

async function registerIfNeeded() { /* optional: call /auth/signup then /auth/confirm */ }

async function userLogin() {
  const response = await axios.post(`${API_BASE_URL}/auth/login`, { username: "admin", password: "1234Aa!" });
  authToken = response.data.idToken;
}

async function uploadVideo() {
  // 1) ask server for URL
  const metaResponse = await axios.post(`${API_BASE_URL}/media/upload`,
    { originalName: "test-video.mp4", contentType: "video/mp4" },
    { headers: { Authorization: `Bearer ${authToken}` }});
  const { uploadUrl, video } = metaResponse.data;

  // 2) PUT to S3 directly
  const fileData = fs.readFileSync(TEST_VIDEO_FILE_PATH);
  await axios.put(uploadUrl, fileData, { headers: { "Content-Type": "video/mp4" } });

  return video.id;
}

async function startTranscode(videoId) {
  await axios.post(`${API_BASE_URL}/media/transcode/${videoId}`, {}, { headers: { Authorization: `Bearer ${authToken}` }});
}

(async () => {
  await userLogin();
  const videoId = await uploadVideo();
  await startTranscode(videoId);
  const videoList = await axios.get(`${API_BASE_URL}/media/list`, { headers: { Authorization: `Bearer ${authToken}` }});
  console.log("Total videos:", videoList.data.videos.length);
})();