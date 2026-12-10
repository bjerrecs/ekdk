import { cn } from '@/lib/utils';

export default function Brand({ negative, className }: { negative?: boolean; className?: string }) {
  const logo = cn('h-9 w-auto', className);
  if (negative !== undefined) return <img className={logo} src={negative ? '/Negative.svg' : '/Postive.svg'} alt="VATSIM Scandinavia" width={922} height={427} />;
  return <>
    <img className={cn(logo, 'dark:hidden')} src="/Postive.svg" alt="VATSIM Scandinavia" width={922} height={427} />
    <img className={cn(logo, 'hidden dark:block')} src="/Negative.svg" alt="VATSIM Scandinavia" width={922} height={427} />
  </>;
}
