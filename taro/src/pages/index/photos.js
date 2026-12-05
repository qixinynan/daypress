import Taro from '@tarojs/taro';

export function selectPhoto(){
  if(process.env.TARO_ENV==='h5'){
    return new Promise((resolve,reject)=>{
      const input=document.createElement('input');
      input.type='file';input.accept='image/*';input.style.display='none';
      document.body.appendChild(input);
      const finish=(file)=>{input.remove();resolve(file);};
      input.oncancel=()=>finish('');
      input.onchange=async()=>{
        const file=input.files?.[0];
        if(!file){finish('');return;}
        const url=URL.createObjectURL(file);
        try{
          const image=new Image();
          await new Promise((ok,fail)=>{image.onload=ok;image.onerror=fail;image.src=url;});
          const ratio=Math.min(1,720/Math.max(image.naturalWidth,image.naturalHeight));
          const c=document.createElement('canvas');
          c.width=Math.max(1,Math.round(image.naturalWidth*ratio));
          c.height=Math.max(1,Math.round(image.naturalHeight*ratio));
          const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);
          ctx.drawImage(image,0,0,c.width,c.height);
          finish(c.toDataURL('image/jpeg',0.73));
        }catch{input.remove();reject(Error('这张图片无法打开，请试试 JPG 或 PNG。'));}
        finally{URL.revokeObjectURL(url);}
      };
      input.click();
    });
  }
  return Taro.chooseMedia({count:1,mediaType:['image'],sourceType:['album','camera'],sizeType:['compressed']})
    .catch(err=>{
      if(/cancel/i.test(err?.errMsg||''))return null;
      throw Error('无法打开照片，请确认微信相册权限。');
    })
    .then(res=>{
      if(!res)return '';
      const tempFilePath=res.tempFiles?.[0]?.tempFilePath;
      if(!tempFilePath)return '';
      const fs=Taro.getFileSystemManager();
      return new Promise((resolve,reject)=>fs.saveFile({
        tempFilePath,
        success:result=>resolve(result.savedFilePath),
        fail:()=>reject(Error('无法保存照片，请检查微信的可用存储空间。'))
      }));
    });
}
