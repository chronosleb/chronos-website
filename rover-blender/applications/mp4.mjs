export function completeMovie(bytes) {
  let offset = 0;
  const atoms = new Set();
  while (offset + 8 <= bytes.length) {
    let size = bytes.readUInt32BE(offset);
    const type = bytes.toString("ascii", offset + 4, offset + 8);
    let header = 8;
    if (size === 1) {
      if (offset + 16 > bytes.length) return false;
      size = Number(bytes.readBigUInt64BE(offset + 8));
      header = 16;
    } else if (!size) size = bytes.length - offset;
    if (
      !Number.isSafeInteger(size) ||
      size < header ||
      offset + size > bytes.length
    )
      return false;
    atoms.add(type);
    offset += size;
  }
  // libav writes moov when closing the encoder. An in-progress file can
  // already have ftyp and mdat, yet still be truncated and unplayable.
  return (
    offset === bytes.length &&
    ["ftyp", "mdat", "moov"].every((type) => atoms.has(type))
  );
}
