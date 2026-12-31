import {basename} from 'node:path';
const uid='[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}';
const pattern=new RegExp('^meeting-('+uid+')_(track|backup)-('+uid+')_([0-9]{1,8})ms_[a-f0-9]{6}[.](webm|ogg|m4a)$');

export function trackInfo(file){
  const match=pattern.exec(basename(file));
  if(!match)throw Error('Cần tệp micro đã đồng bộ, giữ nguyên tên tải xuống.');
  const [,session,source,person,offset,extension]=match;
  return {session,source,person,offset:Number(offset),extension};
}
