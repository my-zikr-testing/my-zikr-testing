// Keep the workerRelease → manualAppUpdate segment self-contained for historical shells.
let pendingAppUpdateRegistration = null;
let pendingAppRelease = null;
let updateCheckInFlight = false;
let updateModalInFlight = false;
let verifiedWaitingWorker = null;
