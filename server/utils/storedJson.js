'use strict';

// The TEXT columns that hold a list as JSON. One broken or empty row must not
// take every page that lists it down, so reading never throws.

/** The list in a column, empty when there is none. */
const readList = (text) => {
  try {
    const list = JSON.parse(text);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};

/** The items of a media column, without anything that is no item. */
const readItems = (text) => readList(text).filter((item) => item && typeof item === 'object');

module.exports = { readList, readItems };
