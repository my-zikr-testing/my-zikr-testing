async function mergeGuestDataAfterPasswordLogin(uid){
 requireSyncOwner(uid);
 const {data:cloudData,error}=await cloudClient.rpc('get_my_data_sync');
 if(error)throw error;
 requireSyncOwner(uid);
 const expected=cloudRevisionOf(cloudData);
 // Merge live edits made while sign-in was pending before committing either copy.
 if(cloudData)applyPersonalCloudSnapshot(cloudData.payload,true,true);
 profileStore.setItem('mzp_cloud_dirty','1');
 personalCloudReady=true;
 return savePersonalCloudSnapshot(uid,expected);
}
