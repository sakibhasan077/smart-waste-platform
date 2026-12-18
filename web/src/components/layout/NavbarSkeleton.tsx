
export default function NavbarSkeleton() {
  return (
    <header className="h-20 w-full border-b border-gray-200 bg-[#f8f8f4]">
      <div className="mx-auto flex h-full max-w-360 items-center justify-between px-6 md:px-12 lg:px-[5%]">

        {/* Logo Skeleton */}
        <div className="flex items-center gap-2.5">
          <div className="h-10 w-10 animate-pulse rounded-full bg-gray-200" />

          <div className="flex flex-col gap-1.5">
            <div className="h-5 w-24 animate-pulse rounded bg-gray-200" />
            <div className="h-3 w-20 animate-pulse rounded bg-gray-200" />
          </div>
        </div>

        {/* Navigation Skeleton */}
        <nav className="hidden items-center gap-10 md:flex">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="h-4 w-16 animate-pulse rounded bg-gray-200"
            />
          ))}
        </nav>

        {/* Profile Skeleton */}
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 animate-pulse rounded-full bg-gray-200" />
          <div className="hidden h-2 w-2 rotate-45 border-b-2 border-r-2 border-gray-300 sm:block" />
        </div>
      </div>
    </header>
  );
}
