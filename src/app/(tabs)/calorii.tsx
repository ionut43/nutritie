import { Redirect } from 'expo-router';

/** Caloriile sunt în „Doar pentru tine”; linkurile vechi duc acolo. */
export default function Calories() {
  return <Redirect href="/tu" />;
}
