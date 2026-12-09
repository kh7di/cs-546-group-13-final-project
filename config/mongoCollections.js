import {dbConnection} from './mongoConnection.js';

const getCollectionFn = (collection) => {
  let _col = undefined;

  return async () => {
    if (!_col) {
      const db = await dbConnection();
      _col = await db.collection(collection);
    }

    return _col;
  };
};


// add all collections here
export const users = getCollectionFn('users');
export const groups = getCollectionFn('groups');
export const events = getCollectionFn('events');
