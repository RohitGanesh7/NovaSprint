import React, { useState } from 'react';
import EnquiryModal from './EnquiryModal';

/** Any button that opens the enquiry form. */
const EnquiryButton = ({ topic = 'help', className, children, ...rest }) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className} {...rest}>{children}</button>
      {open && <EnquiryModal topic={topic} onClose={() => setOpen(false)} />}
    </>
  );
};

export default EnquiryButton;
