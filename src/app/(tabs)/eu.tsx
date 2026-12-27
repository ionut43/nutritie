import { Redirect } from 'expo-router';

/** Setările se deschid din butonul de sus al primei pagini; linkurile vechi duc acolo. */
export default function SettingsTab() {
  return <Redirect href="/profil" />;
}
