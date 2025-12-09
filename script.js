const CLIENT_ID = "e887fa3ea7d44eb7afd59a2e587f1de9";
let cache = {};

function generateCodeChallenge(codeVerifier) {
  return crypto.subtle
    .digest("SHA-256", new TextEncoder().encode(codeVerifier))
    .then((buffer) => {
      return btoa(String.fromCharCode(...new Uint8Array(buffer)))
        .replace(/=/g, "")
        .replace(/\+/g, "-")
        .replace(/\//g, "_");
    });
}

async function authorise() {
  const codeVerifier = getRandomString(64);
  localStorage.setItem("code_verifier", codeVerifier);

  const codeChallenge = await generateCodeChallenge(codeVerifier);

  const params = new URLSearchParams({
    response_type: "code",
    client_id: CLIENT_ID,
    scope: "user-read-private user-read-email",
    redirect_uri: window.location.origin + window.location.pathname,
    state: getRandomString(16),
    code_challenge_method: "S256",
    code_challenge: codeChallenge,
  });

  window.location.href = `https://accounts.spotify.com/authorize?${params.toString()}`;
}

function getRandomString(length) {
  var result = "";
  var characters =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

  for (var i = 0; i < length; i++) {
    result += characters.charAt(Math.floor(Math.random() * characters.length));
  }

  return result;
}

async function fetchWebApi(endpoint) {
  const res = await fetch(`https://api.spotify.com/${endpoint}`, {
    headers: {
      Authorization: `Bearer ${localStorage.getItem("access_token")}`,
    },
  });
  return await res.json();
}

async function getAlbum(n) {
  const input = document.getElementById(`album-name${n}`);
  const searchString = input.value;

  if (searchString.length === 0) return;

  const res = await fetchWebApi(
    `v1/search?q=${searchString}&type=album&offset=0&limit=1`
  );
  const album = res.albums.items[0];
  document.getElementById(`album-image${n}`).src = album.images[0].url;
  document.getElementById(`album-href${n}`).href = album.external_urls.spotify;
  input.value = album.name;

  cache[n] = {
    img: album.images[0].url,
    name: album.name,
    href: album.external_urls.spotify,
  };

  localStorage.setItem("cache", JSON.stringify(cache));
}

function checkKey(event) {
  if (event.key === "Enter") {
    getAlbum(event.srcElement.attributes.e.value);
  }
}

async function getCode() {
  readCache();

  const params = new URLSearchParams(window.location.search);
  const code = params.get("code");

  if (!code) {
    const storedToken = localStorage.getItem("access_token");
    if (storedToken) return;

    return authorise();
  }

  const codeVerifier = localStorage.getItem("code_verifier");

  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code: code,
    redirect_uri: window.location.origin + window.location.pathname,
    client_id: CLIENT_ID,
    code_verifier: codeVerifier,
  });

  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });

  const data = await response.json();
  localStorage.setItem("access_token", data.access_token);

  window.history.replaceState({}, document.title, window.location.pathname);
}

function readCache() {
  cache = JSON.parse(localStorage.getItem("cache")) ?? {};

  Object.entries(cache).forEach(([k, v]) => {
    document.getElementById(`album-image${k}`).src = v.img;
    document.getElementById(`album-href${k}`).href = v.href;
    document.getElementById(`album-name${k}`).value = v.name;
  });
}

getCode();
