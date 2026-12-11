/**
 * Runs before the page paints. It switches the intro on only for the first page of a visit,
 * and never for someone who has asked their device for less motion. Without scripts there is no intro.
 * The mark is cleared after three seconds so later pages open at their normal pace.
 */
const SWITCH = `try{if(!sessionStorage.getItem("tb_intro")&&!matchMedia("(prefers-reduced-motion: reduce)").matches){sessionStorage.setItem("tb_intro","1");var d=document.documentElement;d.setAttribute("data-intro","");setTimeout(function(){d.removeAttribute("data-intro")},3200)}}catch(e){}`;

/**
 * The stock line from the logo, on its own: it starts from nothing, draws itself left to right,
 * the green dot lands on its tip, and the page comes in behind it. It never blocks a click.
 */
export function Intro() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: SWITCH }} />
      <div className="intro" aria-hidden="true">
        <svg viewBox="5 6 22 16" width="198" height="144">
          <path className="intro-line" d="M8.5 18L12.5 14.2 15.8 16.2 20.5 10.8" pathLength={1} fill="none" strokeWidth="1.05" strokeLinecap="round" strokeLinejoin="round" />
          <circle className="intro-dot" cx="22.6" cy="9.6" r="1.45" />
        </svg>
      </div>
    </>
  );
}
