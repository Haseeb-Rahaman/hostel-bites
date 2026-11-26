import { ParkRideCanvas } from '@/components/customer/park-ride-canvas';

export default function RidePage() {
  return (
    <div className="h-screen w-screen overflow-hidden">
      <ParkRideCanvas fullScreen backHref="/" />
    </div>
  );
}

