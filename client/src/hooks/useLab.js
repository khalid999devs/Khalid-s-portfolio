import { useMemo } from 'react';
import { rows } from 'virtual:lab';
import { fetchLab } from '../api/lab';
import { LISTED, thingsOf } from '../Constants/lab';
import { createList } from './createList';

const useList = createList(fetchLab, rows || LISTED);

/** What is in the coding lab, in the order of the owner, and how the API is doing: 'pending', 'came' or 'failed'. */
export const useLab = () => {
  const { list, answer, retry } = useList();
  const things = useMemo(() => thingsOf(list), [list]);
  return { things, answer, retry };
};
