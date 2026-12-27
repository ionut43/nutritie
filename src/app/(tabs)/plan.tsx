import { Redirect } from 'expo-router';

/** mutată în /saptamana; rămâne pentru linkuri și scurtături vechi */
export default function OldPlan() { return <Redirect href="/saptamana" />; }
