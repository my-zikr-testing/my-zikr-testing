// Generate a two-target Xcode project using only Node, alongside the packaged web assets.
import {mkdirSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
// Use the existing opaque web icon for the test application.
if(process.platform==='darwin'){
 const path='build/Assets.xcassets/AppIcon.appiconset';
 mkdirSync(path,{recursive:true});
 const info={version:1,author:'xcode'};
 writeFileSync('build/Assets.xcassets/Contents.json',JSON.stringify({info}));
 execFileSync('/usr/bin/sips',['-z','1024','1024','../icons/azkar-v1-512.png','--out',path+'/AZKAR.png']);
 writeFileSync(path+'/Contents.json',JSON.stringify({info,images:[
  {filename:'AZKAR.png',idiom:'universal',platform:'ios',size:'1024x1024'}
 ]}));
}
const objects = {};
let number=0;
function add(isa,fields) {
 const key=(++number).toString(16).toUpperCase().padStart(24,'0');
 objects[key]={isa,...fields};
 return key;
}
function configs(settings){
 const buildConfigurations=['Debug','Release'].map(name=>add('XCBuildConfiguration',{
  name,buildSettings:{...settings,...(name==='Debug'?{SWIFT_OPTIMIZATION_LEVEL:'-Onone'}:{})}
 }));
 return add('XCConfigurationList',{buildConfigurations,defaultConfigurationIsVisible:0,defaultConfigurationName:'Release'});
}
function file(path,lastKnownFileType='sourcecode.swift',sourceTree='<group>'){
 return add('PBXFileReference',{path,lastKnownFileType,sourceTree});
}
const group=children=>add('PBXGroup',{children,sourceTree:'<group>'});
const build=fileRef=>add('PBXBuildFile',{fileRef});
const phase=(kind,refs,extra={})=>add('PBX'+kind+'BuildPhase',{
 buildActionMask:2147483647,files:refs.map(build),runOnlyForDeploymentPostprocessing:0,...extra
});
const app=file('App.swift'), widgets=file('Widgets.swift'), shared=file('Shared.swift');
const names=file('../build/Catalog.swift'), web=file('../build/web','folder');
const scenes=file('../build/Scenes','folder');
const icons=file('../build/Assets.xcassets','folder.assetcatalog');
const binary=file('AZKAR.app','wrapper.application','BUILT_PRODUCTS_DIR');
const bundle=file('Widgets.appex','wrapper.app-extension','BUILT_PRODUCTS_DIR');
const products=group([binary,bundle]);
objects[products].name='Products';
const mainGroup=group([app,widgets,shared,names,web,scenes,icons,products]);
const base={
 SDKROOT:'iphoneos',IPHONEOS_DEPLOYMENT_TARGET:'16.0',TARGETED_DEVICE_FAMILY:'1,2',
 CLANG_ENABLE_MODULES:'YES',SWIFT_VERSION:'5.0',AZKAR_ID:'test.azkar.mobile',
 CODE_SIGN_STYLE:'Automatic',CODE_SIGN_ENTITLEMENTS:'Shared.entitlements'
};
function target(name,source,productReference,extension,dependencies){
 const buildPhases=[phase('Sources',[source,shared,names]),phase('Frameworks',[]),
   phase('Resources',extension?[scenes]:[web,icons])];
 if(!extension) buildPhases.push(phase('CopyFiles',[bundle],{
  name:'Embed App Extensions',dstPath:'',dstSubfolderSpec:13
 }));
 const buildConfigurationList=configs({
  PRODUCT_NAME:name,INFOPLIST_FILE:extension?'Widgets.plist':'App.plist',
  PRODUCT_BUNDLE_IDENTIFIER:extension?'$(AZKAR_ID).widgets':'$(AZKAR_ID)',
  LD_RUNPATH_SEARCH_PATHS:extension?'$(inherited) @executable_path/Frameworks @executable_path/../../Frameworks':'$(inherited) @executable_path/Frameworks',
  ...(extension?{APPLICATION_EXTENSION_API_ONLY:'YES',SKIP_INSTALL:'YES'}:{ASSETCATALOG_COMPILER_APPICON_NAME:'AppIcon'})
 });
 return add('PBXNativeTarget',{name,productName:name,productReference,buildPhases,dependencies,
  buildConfigurationList,buildRules:[],productType:'com.apple.product-type.'+(extension?'app-extension':'application')});
}
const rootObject=add('PBXProject',{
 buildConfigurationList:configs(base),compatibilityVersion:'Xcode 14.0',developmentRegion:'ru',
 knownRegions:['ru','Base'],mainGroup,productRefGroup:products,projectDirPath:'',projectRoot:''
});
const ext=target('Widgets',widgets,bundle,true,[]);
const targetProxy=add('PBXContainerItemProxy',{containerPortal:rootObject,proxyType:1,
 remoteGlobalIDString:ext,remoteInfo:'Widgets'});
const dep=add('PBXTargetDependency',{target:ext,targetProxy});
objects[rootObject].targets=[target('AZKAR',app,binary,false,[dep]),ext];
function encode(value){
 if(Array.isArray(value))return '('+value.map(encode).join(',')+')';
 if(typeof value==='object')return '{\n'+Object.entries(value).map(([k,v])=>k+' = '+encode(v)+';').join('\n')+'\n}';
 return JSON.stringify(value);
}
mkdirSync('ios/AZKAR.xcodeproj',{recursive:true});
writeFileSync('ios/AZKAR.xcodeproj/project.pbxproj','// !$*UTF8*$!\n'+encode({
 archiveVersion:1,classes:{},objectVersion:56,objects,rootObject
})+'\n');
