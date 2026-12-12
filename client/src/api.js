import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  withCredentials: true, // send the httpOnly session cookie
});

/** Pulls a readable message out of an axios error. */
export function errMsg(err) {
  if (err.response?.data?.message) return err.response.data.message;
  if (err.code === 'ERR_NETWORK')
    return 'Cannot reach the server. Is the backend running on port 5000?';
  return 'Something went wrong. Please try again.';
}

export default api;
