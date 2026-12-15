/** `2016-05-20` as `20/05/2016`, without time-zone shifts. */
export const formatDay = (value: string): string => value.split('-').reverse().join('/');
