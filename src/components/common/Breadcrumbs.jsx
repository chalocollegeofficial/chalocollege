import React from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

const Breadcrumbs = ({ items = [], className = '' }) => (
  <nav aria-label="Breadcrumb" className={className}>
    <ol className="flex flex-wrap items-center gap-1 text-sm text-gray-600">
      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        return (
          <React.Fragment key={`${item.path || item.label}-${index}`}>
            <li>
              {!isLast && item.path ? (
                <Link className="hover:text-blue-700 hover:underline" to={item.path}>
                  {item.label}
                </Link>
              ) : (
                <span aria-current={isLast ? 'page' : undefined} className={isLast ? 'font-medium text-gray-900' : ''}>
                  {item.label}
                </span>
              )}
            </li>
            {!isLast ? (
              <li aria-hidden="true">
                <ChevronRight className="h-4 w-4 text-gray-400" />
              </li>
            ) : null}
          </React.Fragment>
        );
      })}
    </ol>
  </nav>
);

export default Breadcrumbs;
