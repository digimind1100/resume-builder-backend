const { AsyncLocalStorage } = require("async_hooks");

const authStorage = new AsyncLocalStorage();

function requestContext(req, res, next) {
  authStorage.run({ user: null, token: null }, () => next());
}

function setAuthContext({ user = null, token = null } = {}) {
  const store = authStorage.getStore();
  if (!store) return;

  store.user = user;
  store.token = token;
}

function getAuthContext() {
  return authStorage.getStore() || { user: null, token: null };
}

function getCurrentUser() {
  return getAuthContext().user;
}

function getCurrentToken() {
  return getAuthContext().token;
}

module.exports = {
  requestContext,
  setAuthContext,
  getAuthContext,
  getCurrentUser,
  getCurrentToken,
};
