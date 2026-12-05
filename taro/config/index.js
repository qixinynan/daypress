const {defineConfig}=require('@tarojs/cli');
module.exports=defineConfig({
 projectName:'daypress-taro',
 designWidth:750,
 deviceRatio:{640:2.34/2,750:1,828:1.81/2},
 sourceRoot:'src',
 outputRoot:process.env.TARO_ENV==='h5'?'dist-h5':'dist',
 framework:'react',
 compiler:'webpack5',
 cache:{enable:false},
 mini:{},
 h5:{publicPath:'./',staticDirectory:'static',router:{mode:'hash'}}
});
