'use client';

import React from 'react';
import './food-truck.css';

export function FoodTruckShowcase() {
  return (
    <div
      className="food-truck-stage border-[3px] border-[#000000] shadow-[6px_6px_0px_#000000]"
      title="Hover or click to zoom the HostelBites Food Truck"
    >
      <div id="truck">
        <div className="inner">
          <h1>HOTT SNACSS</h1>
          <div className="side">
            <span />
            <span />
          </div>
          <div className="side">
            <span />
            <span />
          </div>
          <div className="side" />
          <div className="side">
            <span />
          </div>
          <div className="side">
            <span />
          </div>
          <div className="side" />
          <div className="shadow" />
          <div className="counter" />
          <div className="menu">
            <h2>Burgers</h2>
            <p>
              <span>Hamburger</span>
              <span>$3</span>
            </p>
            <p>
              <span>Cheeseburger</span>
              <span>$3.50</span>
            </p>
            <p>
              <span>Double Cheese Burger</span>
              <span>$4.50</span>
            </p>
            <p>
              <span>Veggie Burger</span>
              <span>$3</span>
            </p>
            <h2>Hot Dogs</h2>
            <p>
              <span>Hot Dog</span>
              <span>$3</span>
            </p>
            <p>
              <span>Chilli Dog</span>
              <span>$5</span>
            </p>
            <p>
              <span>Veggie Hot Dog</span>
              <span>$3</span>
            </p>
            <h2>Chili</h2>
            <p>
              <span>Cup</span>
              <span>$2</span>
            </p>
            <p>
              <span>Bowl</span>
              <span>$4</span>
            </p>
            <h2>Sides</h2>
            <p>
              <span>Chips</span>
              <span>$1</span>
            </p>
            <p>
              <span>Fries</span>
              <span>$2</span>
            </p>
            <p>
              <span>Sweet Potato Fries</span>
              <span>$3</span>
            </p>
            <p>
              <span>Onion Rings</span>
              <span>$3</span>
            </p>
            <h2>Drinks</h2>
            <p>
              <span>Soda</span>
              <span>$1</span>
            </p>
            <p>
              <span>Iced Tea</span>
              <span>$1</span>
            </p>
            <p>
              <span>Fresh Squeezed Lemonade</span>
              <span>$2</span>
            </p>
          </div>
        </div>
      </div>

      <svg className="hidden" version="1.1" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <filter id="squiggly">
            <feTurbulence
              baseFrequency="0.05 0.025"
              id="turbulence"
              numOctaves="3"
              result="noise"
              seed="0"
            />
            <feDisplacementMap
              id="displacement"
              in2="noise"
              in="SourceGraphic"
              scale="2"
            />
          </filter>
          <filter id="squiggly2">
            <feTurbulence
              baseFrequency="0.04 0.015"
              id="turbulence2"
              numOctaves="3"
              result="noise"
              seed="1"
            />
            <feDisplacementMap in2="noise" in="SourceGraphic" scale="3" />
          </filter>
        </defs>
      </svg>
    </div>
  );
}

