import React from 'react';

interface InputWithIconProps extends React.InputHTMLAttributes<HTMLInputElement> {
  icon: React.ReactNode;
  /** Elemen di sisi kanan input (mis. tombol tampil/sembunyikan password) */
  rightElement?: React.ReactNode;
}

/** Input dengan ikon di kiri. Murni presentasi, props input diteruskan apa adanya. */
const InputWithIcon = ({ icon, rightElement, style, ...inputProps }: InputWithIconProps) => (
  <div className="input-icon-wrap">
    <span className="input-icon" aria-hidden="true">{icon}</span>
    <input
      className="form-input"
      style={{ paddingLeft: 42, ...(rightElement ? { paddingRight: 42 } : {}), ...style }}
      {...inputProps}
    />
    {rightElement}
  </div>
);

export default InputWithIcon;
