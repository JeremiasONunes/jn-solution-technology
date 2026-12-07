
export default function Container({ className = "", children }) {
  return (
    <div className={`mx-auto w-full px-5 md:px-10 lg:px-[150px] ${className}`}>
      {children}
    </div>
  );
}
