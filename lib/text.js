// "1 item", "2 items"
export const plural = (count, word) => `${count} ${word}${Number(count) === 1 ? '' : 's'}`;
