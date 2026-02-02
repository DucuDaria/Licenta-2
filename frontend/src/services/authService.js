import axios from './axiosInstance';

export const login = async (email, parola) => {
  const res = await axios.post('/api/auth/login', { email, parola });
  return res.data;
};

export const register = async (uid, email, parola) => {
  const res = await axios.post('/api/auth/register', { uid, email, parola });
  return res.data;
};
