export default function BrandMark() {
  return <span className="brand-mark" aria-hidden="true">
    <img src={import.meta.env.BASE_URL + 'bluemoon-logo.png'} alt="" />
  </span>;
}
