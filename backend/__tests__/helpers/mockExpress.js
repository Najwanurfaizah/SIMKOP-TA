/**
 * Helper minimal untuk membuat mock objek Express (req, res, next)
 * saat menguji controller dan middleware secara terisolasi.
 */
const createMockReq = (overrides = {}) => ({
  body: {},
  params: {},
  query: {},
  headers: {},
  user: {},
  file: undefined,
  files: undefined,
  originalUrl: '',
  ...overrides
});

const createMockRes = () => {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  res.send = jest.fn().mockReturnValue(res);
  return res;
};

const createMockNext = () => jest.fn();

module.exports = {
  createMockReq,
  createMockRes,
  createMockNext
};
