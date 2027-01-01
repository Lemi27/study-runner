import cover from "../assets/cover.jpg";

/** The picture and name at the top of the pages before logging in. */
export function Cover() {
  return (
    <div
      className="h-[34svh] max-h-96 min-h-48 shrink-0 bg-[#8fdcff] bg-cover bg-[center_62%]"
      style={{ backgroundImage: `url(${cover})` }}
    >
      <h1 className="shout outlined mx-auto max-w-md p-5 pt-[max(1.25rem,env(safe-area-inset-top))] text-5xl md:max-w-4xl">
        Study
        <br />
        Runner
      </h1>
    </div>
  );
}
