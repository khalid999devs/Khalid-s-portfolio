/** What went wrong with a request, in words for the person in front of it. */
export const wordsFor = (error) =>
  error.response?.data?.msg || (error.response ? 'The server had a problem.' : 'No connection to the server.');
