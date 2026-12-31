/**
 * LiteSpeed's Node wrapper stops the app after a quiet period, and the next
 * visitor waits for a cold start. It reads these two inside listen(), so this
 * has to run before that. 0 means never. The wrapper still exits when its
 * socket is replaced, so a restart leaves nothing behind.
 */
const IDLE_LIMITS = ['LSAPI_PGRP_MAX_IDLE', 'LSAPI_MAX_IDLE'];

/** `LsNode` is the global the wrapper defines. Returns whether it was found. */
const stayAwake = (env = process.env, wrapper = global.LsNode) => {
  if (!wrapper) return false;
  for (const name of IDLE_LIMITS) env[name] = '0';
  return true;
};

module.exports = { stayAwake };
