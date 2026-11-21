import React from 'react';
import './test.scss';

const TestComponent = () => {
  return (
    <div className="test-container">
      <h1 className="test-header">SCSS Test Component</h1>
      <div className="test-content">
        <p>Regular paragraph</p>
        <p className="highlight">Highlighted paragraph</p>
      </div>
      <div className="test-footer">
        Footer content
      </div>
    </div>
  );
};

export default TestComponent;