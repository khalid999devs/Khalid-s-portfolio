import axios from 'axios';
import { serverOrigin } from './requests';

// Imported by the admin entry pages, not by main.jsx: the public pages use
// src/api/http.js, so axios stays out of the bundle every visitor downloads.
axios.defaults.baseURL = serverOrigin;

/**
 * Every request carries the session cookie; all of them go to our own API. A
 * default, because a call that forgets it looks like a lost session.
 */
axios.defaults.withCredentials = true;
