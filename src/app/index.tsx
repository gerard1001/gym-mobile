import { Redirect } from 'expo-router';
import { useAuth } from '@/lib/auth';

/** Sends each state to its first screen. Protected screens fall back here when their guard turns off. */
export default function Index() {
  const { status } = useAuth();
  switch (status) {
    case 'welcome':
      return <Redirect href="/welcome" />;
    case 'staffSignedOut':
      return <Redirect href="/staff-sign-in" />;
    case 'staffSignedIn':
      return <Redirect href="/door" />;
    case 'signedOut':
      return <Redirect href="/sign-in" />;
    case 'needsGym':
      return <Redirect href="/pick-gym" />;
    case 'signedIn':
      return <Redirect href="/home" />;
    default:
      return null;
  }
}
