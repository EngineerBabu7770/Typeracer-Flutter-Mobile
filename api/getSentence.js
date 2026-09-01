const Quote = require("inspirational-quotes");

const getSentence = async () => {
  const quote = Quote.getRandomQuote();

  return quote.split(" ");
};

module.exports = getSentence;
