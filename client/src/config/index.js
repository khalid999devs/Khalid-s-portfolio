// Set by scripts/build-deploy.sh. Vite writes VITE_* into the code and the unused
// branch is dropped, so the Upwork build does not contain the contact address at
// all; the script checks that. Unset means false.
export const isUpwork = import.meta.env.VITE_IS_UPWORK === 'true';
